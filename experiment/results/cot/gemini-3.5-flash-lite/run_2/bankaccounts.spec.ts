describe("Bank Accounts", () => {
  let testUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    // Fetch a user from the seeded database to use for login
    cy.database("find", "users", {}).then((user) => {
      testUser = user;
    });
  });

  it("should display existing bank accounts for the logged-in user", () => {
    cy.loginByXstate(testUser.username);
    
    // Navigate to Bank Accounts via sidenav or direct URL visit
    cy.visit("/bankaccounts");

    // Verify bank accounts list is displayed
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.greaterThan", 0);
  });

  it("should validate bank account form inputs and disable/enable submit button", () => {
    cy.loginByXstate(testUser.username);
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-form").should("be.visible");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Enter invalid bank name (< 5 chars)
    cy.getBySel("bankaccount-bankName-input").type("Test");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix bank name
    cy.getBySel("bankaccount-bankName-input").clear().type("First National Bank");
    cy.getBySel("bankaccount-submit").should("not.be.disabled");

    // Enter invalid routing number (!= 9 chars)
    cy.getBySel("bankaccount-routingNumber-input").clear().type("123");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix routing number
    cy.getBySel("bankaccount-routingNumber-input").clear().type("987654321");
    cy.getBySel("bankaccount-submit").should("not.be.disabled");

    // Enter invalid account number (< 9 digits)
    cy.getBySel("bankaccount-accountNumber-input").clear().type("12345");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix account number
    cy.getBySel("bankaccount-accountNumber-input").clear().type("12345678901");
    cy.getBySel("bankaccount-submit").should("not.be.disabled");
  });

  it("should allow a user to create a new bank account", () => {
    cy.loginByXstate(testUser.username);
    cy.visit("/bankaccounts");

    cy.getBySel("bankaccount-new").click();
    cy.url().should("include", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("Community Trust Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    // Verify redirection back to bank accounts list and new account presence
    cy.url().should("include", "/bankaccounts");
    cy.getBySel("bankaccount-list").contains("Community Trust Bank").should("be.visible");
  });

  it("should allow a user to delete a bank account", () => {
    cy.loginByXstate(testUser.username);
    cy.visit("/bankaccounts");

    // Ensure bank accounts exist before deleting
    cy.getBySelLike("bankaccount-list-item-").first().as("targetAccount");
    
    cy.get("@targetAccount").within(() => {
      cy.getBySel("bankaccount-delete").click();
    });

    // Verify the account is marked as deleted or removed
    cy.get("@targetAccount").contains("(Deleted)").should("be.visible");
  });

  it("should display an empty state when the user has no bank accounts", () => {
    // Remove all existing bank accounts for testUser via database or mocking,
    // or log in as a user with zero bank accounts if available.
    // Here we clear bank accounts for testUser from database if needed or verify empty list component.
    cy.database("find", "bankaccounts", { userId: testUser.id }).then((account: any) => {
      if (account) {
        cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`);
      }
    });

    cy.loginByXstate(testUser.username);
    cy.visit("/bankaccounts");

    cy.getBySel("empty-list-header").should("be.visible");
    cy.getBySel("empty-list-header").contains("No Bank Accounts").should("be.visible");
  });
});
