describe("Bank Accounts", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "tara_snyder" }).then((u) => {
      user = u;
    });
  });

  it("should allow a user to view a list of bank accounts", () => {
    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts");

    cy.getBySel("bankaccount-list").should("be.visible");
    cy.database("filter", "bankAccounts", { userId: user.id }).then((accounts: any[]) => {
      accounts.forEach((account) => {
        cy.getBySel(`bankaccount-list-item-${account.id}`).should("be.visible");
        cy.contains(account.bankName).should("be.visible");
      });
    });
  });

  it("should display empty list when user has no bank accounts", () => {
    cy.database("find", "users", { username: "contact1" }).then((emptyUser: any) => {
      cy.loginByXstate("contact1");
      cy.visit("/bankaccounts");

      cy.getBySel("empty-list-header").should("be.visible");
      cy.contains("No Bank Accounts").should("be.visible");
    });
  });

  it("should validate bank account creation form inputs", () => {
    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid bank name (too short)
    cy.getBySel("bankaccount-bankName-input").type("Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix bank name, invalid routing number (not 9 digits)
    cy.getBySel("bankaccount-bankName-input").clear().type("Valid Bank Name");
    cy.getBySel("bankaccount-routingNumber-input").clear().type("12345");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix routing number, invalid account number (too short)
    cy.getBySel("bankaccount-routingNumber-input").clear().type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").clear().type("12345");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix account number to be valid (9-12 digits)
    cy.getBySel("bankaccount-accountNumber-input").clear().type("123456789");
    cy.getBySel("bankaccount-submit").should("not.be.disabled");
  });

  it("should allow a user to create a new bank account", () => {
    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts/new");

    const bankName = "Test Savings Bank";
    const routingNumber = "987654321";
    const accountNumber = "12345678901";

    cy.getBySel("bankaccount-bankName-input").type(bankName);
    cy.getBySel("bankaccount-routingNumber-input").type(routingNumber);
    cy.getBySel("bankaccount-accountNumber-input").type(accountNumber);
    cy.getBySel("bankaccount-submit").click();

    cy.url().should("include", "/bankaccounts");
    cy.contains(bankName).should("be.visible");
  });

  it("should allow a user to delete a bank account", () => {
    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts");

    cy.database("filter", "bankAccounts", { userId: user.id, isDeleted: false }).then((accounts: any[]) => {
      const accountToDelete = accounts[0];
      cy.getBySel(`bankaccount-list-item-${accountToDelete.id}`)
        .getBySel("bankaccount-delete")
        .click();

      cy.getBySel(`bankaccount-list-item-${accountToDelete.id}`).contains("(Deleted)");
    });
  });
});
