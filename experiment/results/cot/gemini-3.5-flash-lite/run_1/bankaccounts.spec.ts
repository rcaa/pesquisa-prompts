describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    // Login using a standard user with pre-seeded data or test user
    cy.loginByXstate("tara_pratt");
    // Navigate to Bank Accounts view
    cy.getBySel("sidenav-bankaccounts").click();
  });

  it("should display an empty state when no bank accounts exist", () => {
    // Remove all existing bank accounts for the current user via database/API or mock if needed,
    // or use a user known to have no bank accounts. Let's check database or clear via API.
    cy.database("find", "users", { username: "tara_pratt" }).then((user: any) => {
      cy.database("find", "bankAccounts", { userId: user.id }).then((account: any) => {
        if (account) {
          cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`);
        }
      });
    });

    cy.reload();
    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
  });

  it("should validate bank account form inputs", () => {
    cy.getBySel("bankaccount-new").click();
    cy.getBySel("bankaccount-form").should("be.visible");

    // Submit button should be disabled initially or upon invalid input
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Type invalid data (too short bank name, incorrect routing number length, etc.)
    cy.getBySel("bankaccount-bankName-input").type("Test");
    cy.getBySel("bankaccount-routingNumber-input").type("123");
    cy.getBySel("bankaccount-accountNumber-input").type("123");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should successfully create a new bank account", () => {
    cy.getBySel("bankaccount-new").click();
    cy.getBySel("bankaccount-form").should("be.visible");

    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    // Verify redirection to bank accounts list and presence of new account
    cy.url().should("include", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.contains("First National Bank").should("be.visible");
  });

  it("should delete an existing bank account", () => {
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").first().as("firstAccount");

    cy.get("@firstAccount").within(() => {
      cy.getBySel("bankaccount-delete").click();
    });

    // Verify the account is marked as deleted or removed
    cy.contains("(Deleted)").should("be.visible");
  });
});
