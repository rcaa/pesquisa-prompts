describe("Bank Accounts", () => {
  let user: any;

  beforeEach(() => {
    cy.database("find", "users", { username: "tara_sawayn" }).then((u) => {
      user = u;
    });
    cy.task("db:seed");
    cy.loginByXstate("tara_sawayn");
  });

  it("should display a list of bank accounts", () => {
    cy.database("filter", "bankAccounts", { userId: user.id }).then((bankAccounts: any[]) => {
      cy.visit("/bankaccounts");
      cy.getBySel("bankaccount-list").should("be.visible");
      cy.getBySelLike("bankaccount-list-item").should("have.length", bankAccounts.length);

      bankAccounts.forEach((account) => {
        cy.getBySel(`bankaccount-list-item-${account.id}`).should("contain", account.bankName);
      });
    });
  });

  it("should show empty list state when no bank accounts exist", () => {
    cy.database("filter", "bankAccounts", { userId: user.id }).then((bankAccounts: any[]) => {
      bankAccounts.forEach((account) => {
        cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`);
      });
    });

    cy.visit("/bankaccounts");
    cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
  });

  it("should validate bank account form input fields", () => {
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid bank name (too short)
    cy.getBySel("bankaccount-bankName-input").type("Test");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix bank name
    cy.getBySel("bankaccount-bankName-input").clear().type("First National Bank");
    cy.getBySel("bankaccount-submit").should("be.enabled");

    // Invalid routing number (not 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").clear().type("12345");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix routing number
    cy.getBySel("bankaccount-routingNumber-input").clear().type("987654321");
    cy.getBySel("bankaccount-submit").should("be.enabled");

    // Invalid account number (too short)
    cy.getBySel("bankaccount-accountNumber-input").clear().type("123");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix account number
    cy.getBySel("bankaccount-accountNumber-input").clear().type("12345678901");
    cy.getBySel("bankaccount-submit").should("be.enabled");
  });

  it("should create a new bank account successfully", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-new").click();

    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("Community Federal Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("111222333");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "Community Federal Bank");
  });

  it("should delete (soft-delete) an existing bank account", () => {
    cy.visit("/bankaccounts");

    cy.database("find", "bankAccounts", { userId: user.id, isDeleted: false }).then(
      (bankAccount: any) => {
        cy.getBySel(`bankaccount-list-item-${bankAccount.id}`).within(() => {
          cy.getBySel("bankaccount-delete").click();
        });

        cy.getBySel(`bankaccount-list-item-${bankAccount.id}`).should("contain", "(Deleted)");
      }
    );
  });
});
